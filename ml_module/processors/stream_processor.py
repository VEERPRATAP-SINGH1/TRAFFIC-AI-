"""
Camera Stream Processor
========================
Reads RTSP/HTTP camera streams (or local video files for testing),
runs frame-by-frame detection, and pushes density results to the
FastAPI backend via HTTP POST.

Can be deployed as a standalone Edge process near each camera,
or centrally for multiple streams.

Usage:
    processor = StreamProcessor(
        camera_id="CAM-CHD-001",
        stream_url="rtsp://192.168.1.10:554/stream1",
        intersection_id="CHD-001",
        api_base="http://backend:8000",
    )
    asyncio.run(processor.run())
"""

import asyncio
import base64
import logging
import time
from typing import Optional

import cv2
import httpx
import numpy as np

from detectors.vehicle_detector import VehicleDetector, LaneSegmenter
from utils.logger import setup_logger

logger = setup_logger("stream_processor")


class StreamProcessor:
    """
    Per-camera processing pipeline:
    1. Open RTSP/video stream
    2. Sample frames at target FPS
    3. Run YOLOv8 detection
    4. POST density data to backend API
    5. Optionally stream annotated frames via MJPEG endpoint
    """

    def __init__(
        self,
        camera_id: str,
        stream_url: str,
        intersection_id: str,
        api_base: str = "http://localhost:8000",
        target_fps: float = 5.0,         # process N frames/second
        lane_ids: Optional[list] = None,
        lane_capacity: int = 20,
        model_path: str = "models/yolov8m.pt",
        draw_annotations: bool = False,
    ):
        self.camera_id = camera_id
        self.stream_url = stream_url
        self.intersection_id = intersection_id
        self.api_base = api_base
        self.target_fps = target_fps
        self.draw_annotations = draw_annotations
        self.frame_interval = 1.0 / target_fps
        self.lane_ids = lane_ids or ["N", "S", "E", "W"]
        self.lane_capacity = lane_capacity
        self.model_path = model_path

        self._cap: Optional[cv2.VideoCapture] = None
        self._detector: Optional[VehicleDetector] = None
        self._running = False
        self._http: Optional[httpx.AsyncClient] = None

        # Metrics
        self.frames_processed = 0
        self.errors = 0
        self.last_frame_time = 0.0

    async def run(self):
        """Main processing loop — runs until stopped."""
        self._running = True
        self._http = httpx.AsyncClient(base_url=self.api_base, timeout=2.0)
        logger.info(f"Starting processor: {self.camera_id} → {self.stream_url}")

        self._cap = cv2.VideoCapture(self.stream_url)
        if not self._cap.isOpened():
            logger.error(f"Cannot open stream: {self.stream_url}")
            return

        # Get frame dimensions to set up lane segmenter
        ret, sample_frame = self._cap.read()
        if not ret:
            logger.error("Failed to read first frame")
            return

        h, w = sample_frame.shape[:2]
        segmenter = LaneSegmenter(w, h, mode="vertical", lane_ids=self.lane_ids)

        self._detector = VehicleDetector(
            model_path=self.model_path,
            lane_segmenter=segmenter,
            lane_capacity=self.lane_capacity,
            enable_tracking=True,
        )
        logger.info(f"Detector ready for {self.camera_id} ({w}x{h})")

        while self._running:
            try:
                t_loop_start = time.perf_counter()
                ret, frame = self._cap.read()
                if not ret:
                    logger.warning(f"{self.camera_id}: Frame read failed — attempting reconnect")
                    await asyncio.sleep(2.0)
                    self._cap.release()
                    self._cap = cv2.VideoCapture(self.stream_url)
                    continue

                result = self._detector.detect(frame, draw_annotations=self.draw_annotations)
                self.frames_processed += 1
                self.last_frame_time = time.time()

                await self._push_density(result.lane_counts)

                # Throttle to target FPS
                elapsed = time.perf_counter() - t_loop_start
                sleep_time = max(0.0, self.frame_interval - elapsed)
                await asyncio.sleep(sleep_time)

            except Exception as e:
                self.errors += 1
                logger.error(f"{self.camera_id} error: {e}", exc_info=True)
                await asyncio.sleep(1.0)

        self._cleanup()

    async def _push_density(self, lane_counts: dict):
        """POST lane density data to backend API."""
        payload = {
            "intersection_id": self.intersection_id,
            "lane_data": lane_counts,
        }
        try:
            resp = await self._http.post("/api/v1/updateDensity", json=payload)
            if resp.status_code != 200:
                logger.warning(f"API push failed: {resp.status_code}")
        except Exception as e:
            logger.debug(f"API push error: {e}")

    def stop(self):
        self._running = False

    def _cleanup(self):
        if self._cap:
            self._cap.release()
        logger.info(f"Stream processor stopped: {self.camera_id} "
                    f"(processed {self.frames_processed} frames, {self.errors} errors)")


# ── Multi-camera orchestrator ─────────────────────────────────────────────────
class MultiCameraOrchestrator:
    """
    Launches and manages multiple StreamProcessor instances concurrently.
    Each camera runs in its own asyncio task.
    """

    def __init__(self, cameras: list, api_base: str = "http://localhost:8000"):
        self.cameras = cameras  # list of dicts with camera config
        self.api_base = api_base
        self._processors: list[StreamProcessor] = []

    async def run_all(self):
        tasks = []
        for cam in self.cameras:
            proc = StreamProcessor(
                camera_id=cam["camera_id"],
                stream_url=cam["stream_url"],
                intersection_id=cam["intersection_id"],
                api_base=self.api_base,
                target_fps=cam.get("fps", 5.0),
                lane_ids=cam.get("lanes", ["N", "S", "E", "W"]),
                lane_capacity=cam.get("capacity", 20),
            )
            self._processors.append(proc)
            tasks.append(asyncio.create_task(proc.run()))

        logger.info(f"Launched {len(tasks)} camera processors")
        await asyncio.gather(*tasks)

    def stop_all(self):
        for proc in self._processors:
            proc.stop()


# ── Entry point for standalone edge deployment ────────────────────────────────
if __name__ == "__main__":
    import json, sys

    # Load camera config from JSON file
    config_path = sys.argv[1] if len(sys.argv) > 1 else "camera_config.json"
    with open(config_path) as f:
        config = json.load(f)

    orchestrator = MultiCameraOrchestrator(
        cameras=config["cameras"],
        api_base=config.get("api_base", "http://localhost:8000"),
    )
    asyncio.run(orchestrator.run_all())

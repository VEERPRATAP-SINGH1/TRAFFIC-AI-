"""Traffic Monitor — Camera feed orchestrator."""


class TrafficMonitor:
    """
    Manages camera stream connections and routes frames
    to the ML detection pipeline.
    """
    def __init__(self):
        self.active_cameras = {}

    def register_camera(self, camera_id: str, stream_url: str):
        self.active_cameras[camera_id] = stream_url

    def get_active_cameras(self):
        return list(self.active_cameras.keys())

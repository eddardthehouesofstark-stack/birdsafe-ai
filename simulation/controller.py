from ai.bird_detector import BirdDetector
from ai.bird_tracker import BirdTracker
from ai.collision_predictor import CollisionPredictor
from simulation.glass_zone import GlassZone
from acoustic.warning_controller import WarningController


class SimulationController:
    def __init__(self):
        self.detector = BirdDetector()
        self.tracker = BirdTracker()

        self.glass = GlassZone(300, 100, 700, 600)
        self.predictor = CollisionPredictor(self.glass.bounds)

        self.warning = WarningController(cooldown=5)

    def process_frame(self, frame):
        detections = self.detector.detect(frame)
        tracked_birds = self.tracker.update(detections)

        results = []

        for bird in tracked_birds:
            prediction = self.predictor.predict(bird)

            warning_triggered = self.warning.check_risk(
                prediction["risk"]
            )

            results.append({
                "bird_id": bird["id"],
                "bbox": bird["bbox"],
                "risk": prediction["risk"],
                "distance": prediction["distance"],
                "warning": warning_triggered
            })

        return results
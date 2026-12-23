
import sys
import cv2
import winsound

from PySide6.QtWidgets import (
    QApplication, QMainWindow, QWidget,
    QVBoxLayout, QLabel, QPushButton
)
from PySide6.QtCore import QThread, Signal

from simulation.controller import SimulationController


class VideoWorker(QThread):
    update_status = Signal(str)

    def run(self):
        controller = SimulationController()
        cap = cv2.VideoCapture(0)

        if not cap.isOpened():
            self.update_status.emit("Camera unavailable")
            return

        self.update_status.emit("LIVE SIMULATION RUNNING")

        try:
            while True:
                success, frame = cap.read()

                if not success:
                    break

                results = controller.process_frame(frame)

                for bird in results:
                    x1, y1, x2, y2 = map(int, bird["bbox"])

                    risk = bird["risk"]
                    color = (0, 0, 255) if risk == "HIGH" else (0, 255, 0)

                    cv2.rectangle(
                        frame, (x1, y1), (x2, y2), color, 2
                    )

                    cv2.putText(
                        frame,
                        f"ID {bird['bird_id']} | {risk}",
                        (x1, y1 - 10),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.6, color, 2
                    )

                    if bird.get("warning", False):
                        winsound.Beep(1200, 500)
                        print("ACOUSTIC WARNING ACTIVATED")

                cv2.imshow(
                    "BIRDSAFE AI - Live Detection", frame
                )

                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break

        except Exception as error:
            self.update_status.emit(f"ERROR: {error}")

        finally:
            cap.release()
            cv2.destroyAllWindows()
            self.update_status.emit("Simulation stopped")


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()

        self.setWindowTitle("BIRDSAFE AI")
        self.resize(1100, 700)

        central = QWidget()
        self.setCentralWidget(central)

        layout = QVBoxLayout(central)

        title = QLabel("BIRDSAFE AI")
        title.setStyleSheet(
            "font-size: 32px; font-weight: bold; color: #9BE564;"
        )

        subtitle = QLabel(
            "AI-Powered Bird Collision Prevention System"
        )

        self.status = QLabel("SYSTEM STATUS: READY")

        start_button = QPushButton("START LIVE SIMULATION")
        start_button.setMinimumHeight(50)
        start_button.clicked.connect(self.start_simulation)

        layout.addWidget(title)
        layout.addWidget(subtitle)
        layout.addWidget(self.status)
        layout.addWidget(start_button)
        layout.addStretch()

        self.setStyleSheet("""
            QMainWindow, QWidget {
                background-color: #101820;
                color: white;
                font-family: Segoe UI;
            }
            QPushButton {
                background-color: #9BE564;
                color: #101820;
                font-size: 15px;
                font-weight: bold;
                border-radius: 8px;
                padding: 12px;
            }
        """)

        self.worker = None

    def start_simulation(self):
        if self.worker and self.worker.isRunning():
            return

        self.status.setText("SYSTEM STATUS: STARTING...")
        self.worker = VideoWorker()
        self.worker.update_status.connect(self.update_status)
        self.worker.start()

    def update_status(self, message):
        self.status.setText(f"SYSTEM STATUS: {message}")


if __name__ == "__main__":
    app = QApplication(sys.argv)
    window = MainWindow()
    window.show()
    sys.exit(app.exec())

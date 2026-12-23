import cv2
from ai.bird_detector import BirdDetector

detector = BirdDetector()

image = cv2.imread("assets/videos/test.jpg")

if image is None:
    print("ERROR: Add a bird image at assets/videos/test.jpg")
else:
    birds = detector.detect(image)
    print(f"Birds detected: {len(birds)}")

    for bird in birds:
        print(bird)
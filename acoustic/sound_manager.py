import pygame


class SoundManager:
    def __init__(self):
        pygame.mixer.init()

    def play(self, sound_file):
        try:
            pygame.mixer.music.load(sound_file)
            pygame.mixer.music.play()
        except Exception as error:
            print(f"Audio error: {error}")

    def stop(self):
        pygame.mixer.music.stop()
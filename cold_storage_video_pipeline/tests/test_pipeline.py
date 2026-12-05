"""Fast checks for the deterministic parts (run: python -m pytest tests, or python tests/test_pipeline.py)."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from audio_captions import WordTiming, group_phrases, highlight_mask, tighten_pauses  # noqa: E402
from config import Settings  # noqa: E402
from scene_model import load_storyboard  # noqa: E402


def test_highlight_phrases():
    words = "One of them found out BEFORE it happened. Predict, unpredictable, predicted".split()
    hl = [w for w, m in zip(words, highlight_mask(words)) if m]
    assert hl == ["BEFORE", "it", "happened.", "Predict,", "predicted"]


def test_before_it_starts_not_highlighted():
    words = "predict spoilage before it starts.".split()
    assert highlight_mask(words) == [True, False, False, False, False]


def test_highlight_span_never_split():
    words = [WordTiming(w, i, i + 0.5, hl) for i, (w, hl) in
             enumerate(zip("one of them found out before it happened.".split(), [0, 0, 0, 0, 0, 1, 1, 1]))]
    for g in group_phrases(words, max_words=2):
        texts = [w.text for w in g]
        if "before" in texts:
            assert texts[-3:] == ["before", "it", "happened."]


def test_storyboard_timeline():
    s = Settings.from_env()
    board = load_storyboard(s.scenes_file, "Acme")
    assert len(board.scenes) == 10
    assert board.scenes[0].start == 0 and board.scenes[-1].end == 55
    assert "Acme" in board.scenes[6].narration and "{COMPANY_NAME}" not in board.scenes[9].narration
    assert "Sam, a stocky man" in board.scenes[0].image_prompt  # character bible expanded


def test_tighten_pauses_keeps_alignment():
    import numpy as np

    sr = 48_000
    data = np.zeros((sr * 3, 2), dtype=np.float32)
    bounds = [("Hi.", 0.5, 0.8), ("there", 2.0, 2.3)]
    out, nb = tighten_pauses(data, bounds)
    assert len(out) < len(data)
    assert abs((nb[1][1] - nb[0][2]) - 0.20) < 0.01  # sentence gap capped at 0.20 s
    assert abs((nb[0][2] - nb[0][1]) - 0.3) < 1e-6   # word duration unchanged


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)

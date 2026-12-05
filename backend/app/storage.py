import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path


class ReadingStore:
    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.path = path
        with self._connect() as db:
            db.execute("CREATE TABLE IF NOT EXISTS readings ("
                       "id INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT NOT NULL, payload TEXT NOT NULL)")

    @contextmanager
    def _connect(self):
        db = sqlite3.connect(self.path, timeout=5)
        try:
            with db:
                yield db
        finally:
            db.close()

    def add(self, source: str, payload: dict) -> int:
        with self._connect() as db:
            cursor = db.execute("INSERT INTO readings (source, payload) VALUES (?, ?)",
                                (source, json.dumps(payload)))
            return cursor.lastrowid

    def recent(self, limit: int) -> tuple[list[dict], int]:
        """Newest first."""
        with self._connect() as db:
            rows = db.execute("SELECT id, source, payload FROM readings ORDER BY id DESC LIMIT ?",
                              (limit,)).fetchall()
            total = db.execute("SELECT COUNT(*) FROM readings").fetchone()[0]
        return [{**json.loads(p), "id": i, "source": s} for i, s, p in rows], total

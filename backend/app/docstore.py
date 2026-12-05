import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path


class DocStore:
    """JSON documents grouped by kind, in the same SQLite file as the readings."""

    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.path = path
        with self._connect() as db:
            db.execute("CREATE TABLE IF NOT EXISTS docs (kind TEXT NOT NULL, id TEXT NOT NULL, "
                       "payload TEXT NOT NULL, PRIMARY KEY (kind, id))")

    @contextmanager
    def _connect(self):
        db = sqlite3.connect(self.path, timeout=5)
        try:
            with db:
                yield db
        finally:
            db.close()

    def get(self, kind: str, doc_id: str) -> dict | None:
        with self._connect() as db:
            row = db.execute("SELECT payload FROM docs WHERE kind=? AND id=?", (kind, doc_id)).fetchone()
        return json.loads(row[0]) if row else None

    def all(self, kind: str) -> list[dict]:
        with self._connect() as db:
            rows = db.execute("SELECT payload FROM docs WHERE kind=?", (kind,)).fetchall()
        return [json.loads(r[0]) for r in rows]

    def put(self, kind: str, doc_id: str, payload: dict) -> None:
        with self._connect() as db:
            db.execute("INSERT OR REPLACE INTO docs (kind, id, payload) VALUES (?, ?, ?)",
                       (kind, doc_id, json.dumps(payload)))

    def insert(self, kind: str, doc_id: str, payload: dict) -> bool:
        """False if the id is already taken."""
        try:
            with self._connect() as db:
                db.execute("INSERT INTO docs (kind, id, payload) VALUES (?, ?, ?)",
                           (kind, doc_id, json.dumps(payload)))
        except sqlite3.IntegrityError:
            return False
        return True

    def delete(self, kind: str, doc_id: str) -> None:
        with self._connect() as db:
            db.execute("DELETE FROM docs WHERE kind=? AND id=?", (kind, doc_id))

import copy
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import pytest
from fastapi.testclient import TestClient

from app.config.database import get_database
from app.config.settings import get_settings
from app.main import app
from app.utils.auth import get_current_user_id, get_optional_user_id


def _normalize_dt(value: Any) -> Any:
    if isinstance(value, datetime) and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def _match_condition(doc_val: Any, cond: Any) -> bool:
    if isinstance(cond, dict):
        for op, expected in cond.items():
            if op == "$regex":
                flags = re.IGNORECASE if "i" in cond.get("$options", "") else 0
                if not re.search(expected, str(doc_val or ""), flags):
                    return False
            elif op == "$options":
                continue
            elif op == "$gte":
                if doc_val is None or _normalize_dt(doc_val) < _normalize_dt(expected):
                    return False
            elif op == "$lt":
                if doc_val is None or _normalize_dt(doc_val) >= _normalize_dt(expected):
                    return False
        return True
    return doc_val == cond


def _matches_query(doc: Dict[str, Any], query: Dict[str, Any]) -> bool:
    for key, val in query.items():
        if key == "$or":
            if not any(_matches_query(doc, clause) for clause in val):
                return False
        elif key == "$and":
            if not all(_matches_query(doc, clause) for clause in val):
                return False
        else:
            if not _match_condition(doc.get(key), val):
                return False
    return True


class FakeCursor:
    def __init__(self, docs: List[Dict[str, Any]]) -> None:
        self._docs = docs

    def sort(self, field: str, direction: int = 1) -> "FakeCursor":
        reverse = direction < 0
        self._docs.sort(
            key=lambda d: (
                d.get(field) is not None,
                _normalize_dt(d.get(field)) if d.get(field) is not None else "",
            ),
            reverse=reverse,
        )
        return self

    def skip(self, count: int) -> "FakeCursor":
        self._docs = self._docs[count:]
        return self

    def limit(self, count: int) -> "FakeCursor":
        self._docs = self._docs[:count]
        return self

    def __iter__(self):
        return iter(copy.deepcopy(self._docs))


class FakeDeleteResult:
    def __init__(self, deleted_count: int) -> None:
        self.deleted_count = deleted_count


class FakeCollection:
    def __init__(self) -> None:
        self.docs: List[Dict[str, Any]] = []

    def insert_one(self, doc: Dict[str, Any]) -> None:
        self.docs.append(copy.deepcopy(doc))

    def find_one(
        self,
        query: Dict[str, Any],
        projection: Optional[Dict[str, Any]] = None,
    ) -> Optional[Dict[str, Any]]:
        for doc in self.docs:
            if _matches_query(doc, query):
                return copy.deepcopy(doc)
        return None

    def find(
        self,
        query: Dict[str, Any],
        projection: Optional[Dict[str, Any]] = None,
    ) -> FakeCursor:
        matched = [d for d in self.docs if _matches_query(d, query)]
        return FakeCursor(matched)

    def count_documents(self, query: Dict[str, Any]) -> int:
        return sum(1 for d in self.docs if _matches_query(d, query))

    def update_one(self, query: Dict[str, Any], update: Dict[str, Any]) -> None:
        for doc in self.docs:
            if _matches_query(doc, query):
                if "$set" in update:
                    doc.update(copy.deepcopy(update["$set"]))
                return

    def find_one_and_delete(self, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        for idx, doc in enumerate(self.docs):
            if _matches_query(doc, query):
                return copy.deepcopy(self.docs.pop(idx))
        return None

    def delete_one(self, query: Dict[str, Any]) -> FakeDeleteResult:
        for idx, doc in enumerate(self.docs):
            if _matches_query(doc, query):
                self.docs.pop(idx)
                return FakeDeleteResult(1)
        return FakeDeleteResult(0)

    def delete_many(self, query: Dict[str, Any]) -> FakeDeleteResult:
        before = len(self.docs)
        self.docs = [d for d in self.docs if not _matches_query(d, query)]
        return FakeDeleteResult(before - len(self.docs))


class FakeDatabase:
    def __init__(self) -> None:
        self.collections: Dict[str, FakeCollection] = {}

    def __getitem__(self, name: str) -> FakeCollection:
        if name not in self.collections:
            self.collections[name] = FakeCollection()
        return self.collections[name]


@pytest.fixture
def fake_db() -> FakeDatabase:
    return FakeDatabase()


@pytest.fixture
def client(fake_db: FakeDatabase):
    default_id = get_settings().default_farmer_id
    app.dependency_overrides[get_database] = lambda: fake_db
    app.dependency_overrides[get_current_user_id] = lambda: default_id
    app.dependency_overrides[get_optional_user_id] = lambda: default_id
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def auth_client(fake_db: FakeDatabase):
    """TestClient with real JWT authentication enforced (no auth dependency overrides)."""
    app.dependency_overrides[get_database] = lambda: fake_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

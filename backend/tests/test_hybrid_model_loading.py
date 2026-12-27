import sys
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.routes import hybrid_disease_routes as routes


def test_hybrid_model_loads_on_demand(monkeypatch):
    model = SimpleNamespace(get_status=lambda: {"loaded": False})
    monkeypatch.setitem(
        sys.modules, "app.ai.hybrid_disease_model", SimpleNamespace(hybrid_disease_model=model)
    )
    routes.get_hybrid_disease_model.cache_clear()
    try:
        assert routes.hybrid_model_status() == {"loaded": False}
    finally:
        routes.get_hybrid_disease_model.cache_clear()


def test_missing_hybrid_model_returns_503(monkeypatch):
    monkeypatch.setitem(sys.modules, "app.ai.hybrid_disease_model", None)
    routes.get_hybrid_disease_model.cache_clear()
    try:
        with pytest.raises(HTTPException) as exc:
            routes.hybrid_model_status()
        assert exc.value.status_code == 503
    finally:
        routes.get_hybrid_disease_model.cache_clear()

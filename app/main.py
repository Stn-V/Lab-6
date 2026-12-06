from pathlib import Path
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import geometry as g

app = FastAPI(title="Лабораторная работа 6 — буква V")
STATIC = Path(__file__).parent / "static"


class Operation(BaseModel):
    type: Literal["scale", "translate", "rotate"]
    # scale / translate
    x: float = 0.0
    y: float = 0.0
    z: float = 0.0
    # rotate: точка на оси, направление оси, угол в градусах
    point: list[float] = Field(default_factory=lambda: [0.0, 0.0, 0.0], min_length=3, max_length=3)
    axis: list[float] = Field(default_factory=lambda: [0.0, 1.0, 0.0], min_length=3, max_length=3)
    angle: float = 0.0


class TransformRequest(BaseModel):
    matrix: Optional[list[list[float]]] = None  # накопленная матрица (4x4)
    operation: Operation


@app.get("/api/model")
def get_model():
    """6a: массив координат вершин и список рёбер."""
    return {"vertices": g.VERTICES, "edges": g.EDGES}


@app.post("/api/transform")
def transform(req: TransformRequest):
    """6b: строит матрицу операции, домножает на накопленную, возвращает вершины."""
    current = req.matrix or g.identity()
    if len(current) != 4 or any(len(r) != 4 for r in current):
        raise HTTPException(400, "Матрица должна быть 4x4")
    op = req.operation
    try:
        if op.type == "scale":
            if 0 in (op.x, op.y, op.z):
                raise ValueError("Коэффициенты масштабирования не должны быть равны 0")
            m_op = g.scaling(op.x, op.y, op.z)
        elif op.type == "translate":
            m_op = g.translation(op.x, op.y, op.z)
        else:
            m_op = g.rotation_about_axis(op.point, op.axis, op.angle)
    except ValueError as e:
        raise HTTPException(400, str(e))
    total = g.mul(m_op, current)
    return {
        "op_matrix": m_op,
        "matrix": total,
        "vertices": g.apply(total, g.VERTICES),
    }


app.mount("/static", StaticFiles(directory=STATIC), name="static")


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html")

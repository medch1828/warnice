"""Prints the structure of the model pickles.  Usage: python scripts/inspect_models.py [files...]"""
import pickle
import sys
from pathlib import Path


def describe(obj, indent="  "):
    print(f"{indent}type: {type(obj).__module__}.{type(obj).__name__}")
    for attr in ("n_features_in_", "feature_names_in_", "classes_", "mean_", "scale_",
                 "data_min_", "data_max_"):
        value = getattr(obj, attr, None)
        if value is not None:
            print(f"{indent}{attr}: {value}")


def main():
    root = Path(__file__).resolve().parent.parent / "models"
    paths = [Path(a) for a in sys.argv[1:]] or [root / "class_model.pkl", root / "rsl_model.pkl"]
    for path in paths:
        print(f"\n=== {path} ===")
        if not path.is_file():
            print("  not found")
            continue
        with path.open("rb") as fh:  # only inspect files you trust: unpickling runs code
            try:
                payload = pickle.load(fh)
            except Exception:
                import joblib
                payload = joblib.load(path)
        if isinstance(payload, dict):
            for key, value in payload.items():
                print(f"[{key!r}]")
                describe(value)
                if isinstance(value, (str, list, tuple, dict)):
                    print(f"  value: {value}")
        else:
            describe(payload)


if __name__ == "__main__":
    main()

# Render deployment

The service runs with `backend/` as its root, `pip install -r requirements.txt`
as its build command, and `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
as its start command. The repository's `.python-version` selects Python 3.12.
Remove or update a conflicting `PYTHON_VERSION` service environment variable,
which takes precedence on Render.

## Hybrid disease model assets

The hybrid endpoint loads its model on demand. The API can start without the
hybrid assets, but the endpoint requires `crop-disease-hybrid/model_weights/config.json`
and the branch weight files named in that configuration. These files are
excluded from this repository. Supply the original, compatible files from
your authorized model artifact store during deployment, or mount them at the
expected location on a service with persistent storage. Avoid committing
large weights or credentials. Verify the files are available after a fresh
deploy. U²-Net segmentation may also download its weights on first use, so
ensure its cache is writable and network access is available.

The model and embedding libraries can require substantial memory. For CPU-only
hosting, install a compatible CPU build of PyTorch and torchvision from the
official PyTorch CPU index before installing the requirements. For example,
use this Render build command

```sh
pip install 'torch==2.6.0' 'torchvision==0.21.0' --index-url https://download.pytorch.org/whl/cpu && pip install -r requirements.txt
```

Check the service's memory limit before enabling model inference.

After deploying, check `/` for API startup and `/health` for database status.
Check `/api/disease-hybrid/models` after provisioning the assets. A 503 means
the hybrid model could not initialize, and the application logs contain the
underlying exception.

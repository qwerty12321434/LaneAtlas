#!/usr/bin/env bash
# Run via Ubuntu WSL from LaneAtlas. All worker installs stay under .workers/.
set -eu
cd "$(dirname "$0")/.."
mkdir -p .workers
cd .workers
export UV_CACHE_DIR="$PWD/cache" UV_PYTHON_INSTALL_DIR="$PWD/python" UV_HTTP_TIMEOUT=480
uv="$PWD/uv-x86_64-unknown-linux-gnu/uv"
if [ ! -x "$uv" ]; then
  curl -fLsS --retry 3 https://github.com/astral-sh/uv/releases/download/0.9.18/uv-x86_64-unknown-linux-gnu.tar.gz -o uv.tar.gz
  tar xzf uv.tar.gz
fi
test -x .venv/bin/python || "$uv" venv --python 3.8 --seed .venv
test -d TopoNet || git clone --depth 1 https://github.com/OpenDriveLab/TopoNet.git TopoNet
test "$(git -C TopoNet rev-parse HEAD)" = 04367644cae97e9b84ea25909c26a93b28c0ff14
test -d mmdetection3d || git clone --depth 1 --branch v1.0.0rc6 https://github.com/open-mmlab/mmdetection3d.git mmdetection3d
if ! echo 'b5a03a60ef9ed3a3340477b9625b2fe0f3e753e6811885a92f76b9a806cffdd5  subset_B.pth' | sha256sum -c -; then
  curl -fLsS --retry 3 https://huggingface.co/OpenDriveLab/toponet_r50_8x1_24e_olv2_subset_B/resolve/main/toponet_r50_8x1_24e_olv2_subset_B.pth -o subset_B.pth
  echo 'b5a03a60ef9ed3a3340477b9625b2fe0f3e753e6811885a92f76b9a806cffdd5  subset_B.pth' | sha256sum -c -
fi
wheel=ortools-9.2.9972-cp38-cp38-manylinux_2_17_x86_64.manylinux2014_x86_64.whl
if ! .venv/bin/python -m zipfile -t "$wheel" >/dev/null 2>&1; then
  curl -fLsS --retry 4 --retry-all-errors "https://github.com/google/or-tools/releases/download/v9.2/$wheel" -o "$wheel"
fi
"$uv" pip install --no-deps "torch==1.9.1+cu111" "torchvision==0.10.1+cu111" -f https://download.pytorch.org/whl/torch_stable.html "mmcv-full==1.5.2" -f https://download.openmmlab.com/mmcv/dist/cu111/torch1.9.0/index.html numpy==1.22.4 scipy==1.8.0 mmdet==2.26.0 mmsegmentation==0.29.1 typing-extensions matplotlib pillow python-dateutil fonttools kiwisolver yapf platformdirs tomli rich opencv-python-headless==4.8.1.78
# Only import dependencies for inference and scoring. Avoid installing the notebooks.
"$uv" pip install --target "$PWD/addons" --no-deps openlanev2==1.1.0 pyquaternion==0.9.9 similaritymeasures==0.6.0 iso3166 chardet tqdm tensorboard networkx==2.8.8 scikit-learn==1.2.2 joblib threadpoolctl shapely==1.8.5 protobuf==3.20.3 absl-py nuscenes-devkit==1.1.11 lyft-dataset-sdk==0.0.8 numba==0.57.1 llvmlite==0.40.1 trimesh==2.35.39 plyfile scikit-image==0.19.3 cachetools pycocotools fire six descartes packaging pandas==1.5.3 pytz requests pyparsing terminaltables addict einops
"$uv" pip install --target "$PWD/extra" --no-deps "./$wheel" imageio tifffile PyWavelets termcolor urllib3 certifi charset-normalizer idna lazy-loader importlib-resources importlib-metadata zipp decorator cycler PyYAML prettytable wcwidth future addict pyquaternion mmengine==0.7.4 contourpy mmcls==0.25.0 tzdata


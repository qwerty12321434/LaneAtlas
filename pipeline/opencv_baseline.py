"""Road marking candidates for pipeline diagnostics only."""
import cv2
import numpy as np

from prepare import DATA


def detect(row):
    c = row["sensor"]["CAM_FRONT"]
    image = cv2.imdecode(np.fromfile(DATA / c["image_path"], dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
    if image is None:
        raise ValueError("Cannot decode front image")
    height, width = image.shape
    gray = cv2.resize(image, (800,450))
    gray[:225] = 0
    gray[425:] = 0
    bright = cv2.morphologyEx(gray, cv2.MORPH_TOPHAT, np.ones((11,11), np.uint8))
    edges = cv2.Canny(bright, 45, 110)
    segments = cv2.HoughLinesP(edges, 1, np.pi/180, 22, minLineLength=32, maxLineGap=12)
    ext = c["extrinsic"]
    origin = np.asarray(ext["translation"])
    basis = np.asarray(ext["rotation"]) @ np.linalg.inv(c["intrinsic"]["K"])
    lines = []
    if segments is None:
        return lines
    for u,v,x,y in segments.reshape(-1,4):
        if abs(y-v) < 9:
            continue
        rays = np.array([[u*width/800,v*height/450,1],[x*width/800,y*height/450,1]]) @ basis.T
        if np.max(rays[:,2]) >= -0.015:
            continue
        points = origin - rays * (origin[2] / rays[:,2:3])
        points = points[points[:,0].argsort()]
        delta = points[1] - points[0]
        if (points[0,0] < 1 or points[1,0] > 50 or np.max(abs(points[:,1])) > 14
                or delta[0] < 1 or abs(delta[1]) > delta[0]):
            continue
        lines.append(dict(id=f"mark-{len(lines)}", points=points.tolist(), score=None))
    return lines

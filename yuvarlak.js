// three.js RoundedBoxGeometry'nin doku koordinatsız hâli: aynı köşeler ve yönler, hiçbir yerde kullanılmayan uv hesabı yok
import { BoxGeometry, Vector3 } from 'three';
export class RoundedBoxGeometry extends BoxGeometry {
  constructor(width = 1, height = 1, depth = 1, segments = 2, radius = .1) {
    const total = segments * 2 + 1; radius = Math.min(width / 2, height / 2, depth / 2, radius);
    super(1, 1, 1, total, total, total); this.type = 'RoundedBoxGeometry'; if (total === 1) return;
    const flat = this.toNonIndexed(); this.index = null;
    this.attributes.position = flat.attributes.position; this.attributes.normal = flat.attributes.normal; this.attributes.uv = flat.attributes.uv;
    const n = new Vector3(), box = new Vector3(width, height, depth).divideScalar(2).subScalar(radius), P = this.attributes.position.array, N = this.attributes.normal.array, h = .5 / total;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2]; n.set(x, y, z);
      n.x -= Math.sign(n.x) * h; n.y -= Math.sign(n.y) * h; n.z -= Math.sign(n.z) * h; n.normalize();
      P[i] = box.x * Math.sign(x) + n.x * radius; P[i + 1] = box.y * Math.sign(y) + n.y * radius; P[i + 2] = box.z * Math.sign(z) + n.z * radius;
      N[i] = n.x; N[i + 1] = n.y; N[i + 2] = n.z;
    }
  }
}

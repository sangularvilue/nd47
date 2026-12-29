// Pinhole visibility of the same tapered curves consumed by Cycles.
// Inputs are in camera coordinates with positive forward depth. A small
// supersample buffer keeps strand edges continuous through subpixel motion.
#include <algorithm>
#include <cmath>
#include <vector>

namespace {
struct Point {
    float x, y, z, r;
};

Point cardinal(const Point& a, const Point& b, const Point& c, const Point& d, float t) {
    // Cardinal interpolation with the same half-tangents as a Catmull-Rom spline.
    const float u = 1 - t;
    const float l = -0.5f * t * u * u, h = -0.5f * u * t * t;
    const float m = u * u * (1 + 2 * t) - h, n = t * t * (1 + 2 * u) - l;
    return {l*a.x + m*b.x + n*c.x + h*d.x,
            l*a.y + m*b.y + n*c.y + h*d.y,
            l*a.z + m*b.z + n*c.z + h*d.z,
            u*b.r + t*c.r};
}

struct Sample { float depth = 1.e6f, value = 0; };

void segment(std::vector<Sample>& grid, int size, float focal, Point p, Point q, float shade) {
    if (std::min(p.z, q.z) <= 0.001f) return;
    const float a = focal / p.z, b = focal / q.z;
    const float x = size*0.5f + p.x*a - 0.5f, y = size*0.5f - p.y*a - 0.5f;
    const float dx = q.x*b - p.x*a, dy = p.y*a - q.y*b;
    const float ra = p.r*a, rb = q.r*b;
    const float radius = std::max(ra,rb);
    const int left = std::max(0, int(std::ceil(x + std::min(dx,0.f) - radius)));
    const int right = std::min(size-1, int(std::floor(x + std::max(dx,0.f) + radius)));
    const int top = std::max(0, int(std::ceil(y + std::min(dy,0.f) - radius)));
    const int bottom = std::min(size-1, int(std::floor(y + std::max(dy,0.f) + radius)));
    if (left > right || top > bottom) return;
    const float inv = 1.f / std::max(1.e-10f, dx*dx + dy*dy);
    // A pixel inside a tapered segment must be within the larger
    // radius of its infinite centre line. Intersect that strip with
    // each scanline to avoid visiting the whole diagonal bounding box.
    // Pad by one pixel so rounding at the edge cannot lose a sample.
    const bool trim = right - left > 6 && std::abs(dy) > 1.f;
    const float slope = trim ? dx / dy : 0.f;
    const float span = radius * std::sqrt(1.f + slope*slope) + 1.f;
    for (int j = top; j <= bottom; ++j) {
        const float mid = x + (j - y)*slope;
        const int lo = trim ? int(std::clamp(std::floor(mid - span), float(left), float(right + 1))) : left;
        const int hi = trim ? int(std::clamp(std::ceil(mid + span), float(left - 1), float(right))) : right;
        for (int i = lo; i <= hi; ++i) {
            const float fx = i-x, fy = j-y;
            const float t = std::clamp((fx*dx + fy*dy)*inv, 0.f, 1.f);
            const float xx = fx - t*dx, yy = fy - t*dy, r = ra + t*(rb-ra);
            if (xx*xx + yy*yy > r*r) continue;
            Sample& sample = grid[j*size+i];
            const float z = p.z + t*(q.z-p.z);
            if (z < sample.depth) sample = {z, shade};
        }
    }
}
}

extern "C" void render_curves(const Point* points, const float* shade, int count, int steps,
                              int width, int ss, float focal, float* result) {
    const int size = width*ss;
    std::vector<Sample> grid(size*size);
    for (int hair = 0; hair < count; ++hair) {
        const auto* path = points + hair*steps;
        auto prev = path[0];
        for (int k = 0; k < steps-1; ++k) {
            const auto a = path[std::max(k-1,0)], b = path[k];
            const auto c = path[k+1], d = path[std::min(k+2,steps-1)];
            for (int n = 1; n <= 3; ++n) {
                const auto end = cardinal(a,b,c,d,n/3.f);
                segment(grid,size,focal*ss,prev,end,shade[hair]);
                prev = end;
            }
        }
    }
    const float factor = 1.f / (ss*ss);
    for (int y = 0; y < size; ++y) for (int x = 0; x < size; ++x) {
        const Sample& sample = grid[y*size+x];
        if (sample.depth > 1.e5f) continue;
        float* pixel = result + 2*((y/ss)*width + x/ss);
        pixel[0] += sample.value*factor;
        pixel[1] += factor;
    }
}

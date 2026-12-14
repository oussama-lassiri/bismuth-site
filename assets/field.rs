//! Run with Bismuth in a Rust project. Redirect stdout to field.csv.
//! The last column holds the height at one point of the drawing.
use bismuth::{gemm_f64, potrf_f64, potrs_f64, Layout::RowMajor, Transpose::NoTrans, Uplo::Lower};
use std::io::{self, Write};

const NX: usize = 25;
const NY: usize = 17;
const W: usize = (NX - 1) * 12 + 1;
const H: usize = (NY - 1) * 9 + 1;

fn product(a: &[f64], b: &[f64], m: usize, k: usize, n: usize) -> Vec<f64> {
    let mut c = vec![0.; m * n];
    gemm_f64(
        RowMajor, NoTrans, NoTrans, m, n, k, 1., a, k, b, n, 0., &mut c, n,
    );
    c
}

// Each right-hand side is a Gaussian sampled at the original knots.
// Bismuth's Cholesky routines use column-major storage. Each solution
// column becomes one row of the row-major interpolation map.
fn map(n: usize, count: usize) -> Vec<f64> {
    let kernel = |x: f64| (-0.38 * x * x).exp();
    let mut a: Vec<_> = (0..n * n)
        .map(|p| kernel((p / n) as f64 - (p % n) as f64))
        .collect();
    let mut weights = Vec::new();
    for t in 0..count {
        let x = (t * (n - 1)) as f64 / (count - 1) as f64;
        for i in 0..n {
            weights.push(kernel(x - i as f64));
        }
    }
    potrf_f64(Lower, n, &mut a, n).unwrap();
    potrs_f64(Lower, n, count, &a, n, &mut weights, n);
    weights
}

fn height(shape: usize, u: f64, v: f64) -> f64 {
    let x = u * 1.38 - 0.19;
    let bell = |a: f64, b: f64| (-a * a - b * b).exp();
    match shape {
        0 => {
            let wave = 6.05 * v + x * 4.6;
            let peak = 0.77 + 0.13 * (v - 0.44) + 0.09 * wave.sin();
            let skirt = 0.10 * bell((x - 0.27) / 0.175, (v - 0.64) / 0.34);
            let spine = 0.43 * bell((x - peak) / 0.152, (v - 0.31) / 0.38);
            let ridge = 0.34 * bell((x - 1.10 + 0.26 * v) / 0.154, (v - 0.69) / 0.42);
            let trough = -0.07 * bell((x - 0.73) / 0.12, (v - 0.68) / 0.20);
            let wake = 0.25 * bell((x - 0.465 + 0.165 * (v - 0.61)) / 0.117, (v - 0.72) / 0.25);
            let ripple = (x * 29. + v * 9. - (4. * wave).sin() * 0.1 + wave.sin() * 1.7).sin();
            skirt
                + spine
                + ridge
                + trough
                + wake
                + 0.103 * (x * 13.9 + v * 5.7).sin() * (0.62 + x * 0.52)
                + 0.118 * ripple * bell((x - 0.85) / 0.37, (v - 0.45) / 0.64)
        }
        1 => {
            let r = ((x - 0.74) * 1.95).hypot(v - 0.49);
            0.55 * (r * 17.).cos() / (1. + r * r * 9.) + 0.05 * (x * 14. + v * 10.).sin()
        }
        _ => {
            let fade = (-((x - 0.8) * 2.65).powi(2)).exp();
            0.37 * fade * ((x * 23. + v * 4.9).cos() * (v * 10. - 1.).sin() + 0.48)
                + 0.067 * (x * 14. - v * 7.).sin()
        }
    }
}

fn main() -> io::Result<()> {
    let tx = map(NX, W);
    let ty = map(NY, H);
    let tx_t: Vec<_> = (0..NX * W).map(|p| tx[(p % W) * NX + p / W]).collect();
    let mut file = io::BufWriter::new(io::stdout().lock());
    writeln!(file, "figure,column,row,height")?;
    for shape in 0..3 {
        let samples: Vec<_> = (0..NX * NY)
            .map(|p| {
                height(
                    shape,
                    (p % NX) as f64 / (NX - 1) as f64,
                    (p / NX) as f64 / (NY - 1) as f64,
                )
            })
            .collect();
        let rows = product(&ty, &samples, H, NY, NX);
        let grid = product(&rows, &tx_t, H, NX, W);
        let mut error = 0_f64;
        for j in 0..NY {
            for i in 0..NX {
                let idx = j * (H - 1) / (NY - 1) * W + i * (W - 1) / (NX - 1);
                error = error.max((grid[idx] - samples[j * NX + i]).abs());
            }
        }
        assert!(error < 1e-12);
        eprintln!(
            "Figure {} — {} × {} • max knot error {error:.3e}",
            shape + 1,
            W,
            H
        );
        for (i, z) in grid.iter().enumerate() {
            writeln!(file, "{},{},{},{:.16}", shape + 1, i % W, i / W, z)?;
        }
    }
    file.flush()
}

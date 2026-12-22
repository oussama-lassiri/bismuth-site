use bismuth::iterative::{cg, Precond, Settings};
use std::ops::Range;

fn main() {
    // Heat flow along a rod of 1000 cells with cold ends.
    let n = 1000;
    let rod = |rows: Range<usize>, k: usize, x: &[f64], y: &mut [f64]| {
        for (i, y) in rows.zip(y.chunks_exact_mut(k)) {
            for l in 0..k {
                let left = if i > 0 { x[(i - 1) * k + l] } else { 0.0 };
                let right = if i + 1 < n { x[(i + 1) * k + l] } else { 0.0 };
                y[l] = 2.0 * x[i * k + l] - left - right;
            }
        }
    };
    let b = vec![1.0; 3 * n]; // three right-hand sides, one after the other
    let (x, report) = cg(n, 3, &rod, Precond::None, &b, &Settings::default());
    assert!(report.converged);
    assert!((x[0] - 500.0).abs() < 1e-3);
    println!("{} steps, x[0] = {:.3}", report.steps, x[0]);
}

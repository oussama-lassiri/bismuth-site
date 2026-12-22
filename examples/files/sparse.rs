use bismuth::{iterative::Settings, sparse::Csr};

fn main() {
    // Steady heat flow on a 300 by 300 plate with cold edges.
    // Every cell receives one unit of heat.
    let side = 300;
    let n = side * side;
    let mut entries = Vec::new();
    for row in 0..side {
        for col in 0..side {
            let i = row * side + col;
            entries.push((i, i, 4.0));
            if row > 0 { entries.push((i, i - side, -1.0)) }
            if row + 1 < side { entries.push((i, i + side, -1.0)) }
            if col > 0 { entries.push((i, i - 1, -1.0)) }
            if col + 1 < side { entries.push((i, i + 1, -1.0)) }
        }
    }
    let a = Csr::from_entries(n, n, &entries).unwrap();
    let (x, report, method) = a.solve(1, &vec![1.0; n], &Settings::default());
    assert!(report.converged && report.residuals[0] <= 1e-10);

    // The plate is symmetric, so opposite corners have the same temperature.
    assert!((x[0] / x[n - 1] - 1.0).abs() < 1e-6);
    println!("{method:?}, {} steps", report.steps);
    println!("residual {:.1e}", report.residuals[0]);
}

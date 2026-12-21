use bismuth::{dsyev, Layout::ColMajor, Uplo::Lower};

fn main() {
    // The symmetric matrix [[2, 1], [1, 2]] has eigenvalues 1 and 3.
    let mut a = [2., 1., 1., 2.];
    let mut w = [0.; 2];
    dsyev(ColMajor, Lower, true, 2, &mut a, 2, &mut w).unwrap();
    assert!((w[0] - 1.).abs() < 1e-14 && (w[1] - 3.).abs() < 1e-14);
    // Column j of a now holds the unit eigenvector for w[j].
    // Check A v = 3 v for the second one.
    let (v0, v1) = (a[2], a[3]);
    let residual = (2. * v0 + v1 - w[1] * v0).abs()
        + (v0 + 2. * v1 - w[1] * v1).abs();
    assert!(residual < 1e-14);
    println!("{:.4} {:.4}", w[0], w[1]);
}

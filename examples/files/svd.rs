use bismuth::svd::{dgesvd, SvdVectors::Thin};

fn main() {
    // A 3 by 2 matrix stored by column.
    // Its columns are orthogonal and have lengths 3 and 1.
    let a = [1., 2., 2., 2. / 3., -2. / 3., 1. / 3.];
    let svd = dgesvd(3, 2, &a, 3, Thin, Thin).unwrap();
    let s = &svd.values;
    assert!((s[0] - 3.).abs() < 1e-14 && (s[1] - 1.).abs() < 1e-14);
    // Rebuild every entry from U, the singular values and V transposed.
    for j in 0..2 {
        for i in 0..3 {
            let entry: f64 = (0..2)
                .map(|k| svd.u[i + 3 * k] * s[k] * svd.vh[k + 2 * j])
                .sum();
            assert!((entry - a[i + 3 * j]).abs() < 1e-14);
        }
    }
    println!("{:.4} {:.4}", s[0], s[1]);
}

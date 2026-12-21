use bismuth::orthogonal::dgels;
use bismuth::CTranspose::NoTrans;

fn main() {
    // Fit y = c0 + c1 x through (0, 1), (1, 2) and (2, 4).
    // The first column holds ones and the second holds x.
    let mut a = [1., 1., 1., 0., 1., 2.];
    let mut y = [1., 2., 4.];
    dgels(NoTrans, 3, 2, 1, &mut a, 3, &mut y, 3).unwrap();
    let (c0, c1) = (y[0], y[1]);
    assert!((c0 - 5. / 6.).abs() < 1e-14 && (c1 - 1.5).abs() < 1e-14);
    println!("intercept {c0:.4}, slope {c1:.4}");
}

use bismuth::{getrf_f64, getri_f64};

fn main() {
    // The rows of A are [1, 2] and [3, 5]. A pivot swap is necessary.
    let mut a = [1., 3., 2., 5.];
    let mut pivots = [0; 2];
    getrf_f64(2, 2, &mut a, 2, &mut pivots).expect("singular matrix");
    // The same buffer now holds L and U. getri consumes those factors.
    getri_f64(2, &mut a, 2, &pivots).expect("inversion failed");
    let expected = [-5., 3., 2., -1.];
    for (got, want) in a.iter().zip(expected) {
        assert!((got - want).abs() < 1e-12);
    }
    println!("inverse by column = {a:?}");
}

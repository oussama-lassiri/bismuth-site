use bismuth::{getrf_f64, getrs_f64, Transpose::NoTrans};

fn main() {
    // Rows of A are [2, 1] and [4, 3].
    let mut a = [2., 4., 1., 3.];
    let mut pivots = [0; 2];
    getrf_f64(2, 2, &mut a, 2, &mut pivots).unwrap();

    let mut b = [5., 13., 3., 7.]; // Two columns
    getrs_f64(NoTrans, 2, 2, &a, 2, &pivots, &mut b, 2);
    assert_eq!(b, [1., 3., 1., 1.]);

    let mut next = [4., 8.];
    getrs_f64(NoTrans, 2, 1, &a, 2, &pivots, &mut next, 2);
    assert_eq!(next, [2., 0.]);
    println!("{b:?} then {next:?}");
}

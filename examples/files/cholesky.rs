use bismuth::{potrf_f64, potrs_f64, Uplo::Lower};

fn main() {
    // Store the lower triangle of [[4, 2], [2, 5]] by column.
    let mut a = [4., 2., 0., 5.];
    let mut b = [8., 12.];
    potrf_f64(Lower, 2, &mut a, 2).unwrap();
    potrs_f64(Lower, 2, 1, &a, 2, &mut b, 2);
    assert_eq!(b, [1., 2.]);
    println!("{b:?}");
}

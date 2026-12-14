use bismuth::complex::{meson_correlators, MesonOp};

fn main() {
    let id = [[1., 0.], [0., 0.], [0., 0.], [1., 0.]];
    let bank = [MesonOp::Diagonal(&[1., 1.])];
    let mut scratch = Vec::new();
    let mut out = [[0., 0.]];
    meson_correlators(2, &bank, &bank, &id, &id, &mut scratch, &mut out);
    assert_eq!(out[0], [-2., 0.]); // Negative trace of the identity
    println!("{out:?}");
}

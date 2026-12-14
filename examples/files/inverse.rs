use bismuth::invert_f64_checked;

fn main() {
    let a = [2., 0., 1., 4.];
    let (inverse, residual) = invert_f64_checked(2, &a).unwrap();
    assert_eq!(inverse, [0.5, 0., -0.125, 0.25]);
    assert!(residual <= 1e-14);
    println!("inverse = {inverse:?}, residual = {residual:e}");
}

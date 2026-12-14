use bismuth::solve_f64_ir;

fn main() {
    // The columns of A are [3, 1] and [1, 2].
    let a = [3., 1., 1., 2.];
    let b = [9., 8.];
    let (x, residual, fallback) =
        solve_f64_ir(2, 1, &a, &b).expect("no verified solution");

    assert!((x[0] - 2.).abs() < 1e-12);
    assert!((x[1] - 3.).abs() < 1e-12);
    assert!(residual <= 1e-14);
    println!("x = {x:?}, residual = {residual:e}, fallback = {fallback}");
}

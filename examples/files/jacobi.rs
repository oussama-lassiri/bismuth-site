use bismuth::{solve_f64_auto, SolvePath};

fn main() {
    // The rows are [4, 1] and [0, 2]. Store them by column.
    let a = [4., 0., 1., 2.];
    let b = [11., 6.];
    let (x, error, path) = solve_f64_auto(2, 1, &a, &b).expect("solve failed");
    match path {
        SolvePath::Jacobi { steps } => println!("Jacobi took {steps} steps"),
        SolvePath::F32Lu => println!("Single-precision LU with refinement"),
        SolvePath::F64Lu => println!("Double-precision LU"),
    }
    assert!(error < 1e-12 && (x[0] - 2.).abs() < 1e-12 && (x[1] - 3.).abs() < 1e-12);
    println!("x = {x:?}, error = {error:e}");
}

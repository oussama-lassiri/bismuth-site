use bismuth::solve_f64_ir;

// F(x,y) = (x² + y - 5, 2x - y - 3).
fn f(x: f64, y: f64) -> [f64; 2] {
    [x * x + y - 5.0, 2.0 * x - y - 3.0]
}

fn main() {
    let (mut x, mut y) = (1.0, 1.0);
    for _ in 0..8 {
        let [a, b] = f(x, y);
        if a.abs().max(b.abs()) < 1e-12 {
            break;
        }
        // Supply the Jacobian by column, first ∂F/∂x and then ∂F/∂y.
        let j = [2.0 * x, 2.0, 1.0, -1.0];
        let (step, linear_error, _) =
            solve_f64_ir(2, 1, &j, &[-a, -b]).expect("singular Jacobian or failed check");
        assert!(linear_error < 1e-12);
        x += step[0];
        y += step[1];
    }
    let [a, b] = f(x, y);
    let error = a.abs().max(b.abs());
    assert!(error < 1e-12 && (x - 2.).abs() < 1e-12 && (y - 1.).abs() < 1e-12);
    println!("x = {x}, y = {y}, nonlinear error = {error:e}");
}

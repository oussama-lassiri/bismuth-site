use bismuth::dirac::{GaugeField, Lattice, op::DiracOp};
use bismuth::dirac::solver::{solve_single_bicgstab, true_rel_residual};

fn main() {
    let gauge = GaugeField::unit(Lattice::new([4, 4, 4, 4]));
    let op = DiracOp::new(&gauge, 0.5, 1.0);
    let mut b = vec![[[[0.; 2]; 3]; 4]; gauge.lat.vol];
    b[0][0][0][0] = 1.; // Point source at the origin
    let (x, stats) = solve_single_bicgstab(&op, &b, 1e-10, 500);
    let residual = true_rel_residual(&op, &x, &b);
    assert!(stats.converged && residual <= 1e-10);
    println!("relative residual = {residual:e}");
}

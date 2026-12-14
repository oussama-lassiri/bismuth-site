use bismuth::dirac::{mg::TwoGridMg, op::DiracOp, GaugeField, Lattice};
use bismuth::dirac::solver::{solve_fgmres_precond, true_rel_residual};

fn main() {
    let gauge = GaugeField::unit(Lattice::new([4; 4]));
    let op = DiracOp::new(&gauge, 0.5, 1.);
    let mut b = vec![[[[0.; 2]; 3]; 4]; gauge.lat.vol];
    b[0][0][0][0] = 1.;

    // Block lengths divide the lattice. Reuse this hierarchy for the same D.
    let mg = TwoGridMg::setup(&op, [2; 4], 6, 2, 42);
    let (x, stats) = solve_fgmres_precond(&op, &b, 16, 1e-10, 80, |r, z| {
        mg.precondition_schur_vcycle(&op, r, z);
    });
    let error = true_rel_residual(&op, &x, &b);
    assert!(stats.converged && error <= 1e-10);
    println!("full relative residual = {error:e}");
}

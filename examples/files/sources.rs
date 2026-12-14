use bismuth::dirac::{op::DiracOp, GaugeField, Lattice};
use bismuth::dirac::solver::{solve_mrhs_bicgstab, true_rel_residual};

fn main() {
    let gauge = GaugeField::unit(Lattice::new([4, 4, 4, 4]));
    let op = DiracOp::new(&gauge, 0.5, 1.);
    let mut sources = vec![vec![[[[0.; 2]; 3]; 4]; gauge.lat.vol]; 2];
    // Two colors at the same space-time point, spin zero.
    for (color, source) in sources.iter_mut().enumerate() {
        source[0][0][color][0] = 1.;
    }
    let (solutions, stats) = solve_mrhs_bicgstab(&op, &sources, 1e-10, 500);
    assert!(stats.converged && stats.max_true_rel_res <= 1e-10);
    assert_eq!(solutions.len(), sources.len());
    for (i, (x, b)) in solutions.iter().zip(&sources).enumerate() {
        let residual = true_rel_residual(&op, x, b);
        assert!(residual <= 1e-10);
        println!("source {i}, relative residual = {residual:e}");
    }
}

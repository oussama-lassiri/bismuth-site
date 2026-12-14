use bismuth::dirac::{op::DiracOp, BoundaryCond, GaugeField, Lattice};
use std::path::Path;

fn main() -> std::io::Result<()> {
    // Pass an openQCD Type-2 file with open temporal boundaries, or use unit links.
    let gauge = match std::env::args_os().nth(1) {
        Some(file) => GaugeField::from_openqcd_file(Path::new(&file), true)?,
        None => GaugeField::unit(Lattice::new([8, 4, 4, 4])),
    };
    let p = gauge.openqcd_plaq(true);
    println!("extent = {:?}, openQCD plaquette = {p}", gauge.lat.dims);
    let op = DiracOp::new_with_bc(&gauge, 0.5, 1.0, BoundaryCond::Open);
    println!("sites = {}", op.lat.vol);
    assert!(p.is_finite() && op.lat.vol == gauge.lat.vol);
    Ok(())
}

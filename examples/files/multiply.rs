use bismuth::{gemm_f64, Layout::RowMajor, Transpose::NoTrans};

fn main() {
    let a = [1., 2., 3., 4., 5., 6.];
    let b = [7., 8., 9., 10., 11., 12.];
    let mut c = [0.; 4];

    gemm_f64(RowMajor, NoTrans, NoTrans,
             2, 2, 3, 1., &a, 3, &b, 2, 0., &mut c, 2);

    assert_eq!(c, [58., 64., 139., 154.]);
    println!("{c:?}");
}

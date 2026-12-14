use bismuth::{gemm_strided_batched_f64, Layout::RowMajor, Transpose::NoTrans};

fn main() {
    let a = [1., 2., 3., 4.]; // Two 1 × 2 rows
    let b = [5., 6.];         // One shared column
    let mut c = [0.; 2];
    gemm_strided_batched_f64(
        RowMajor, NoTrans, NoTrans, 1, 1, 2,
        1., &a, 2, 2, &b, 1, 0, 0., &mut c, 1, 1, 2,
    );
    assert_eq!(c, [17., 39.]);
    println!("{c:?}");
}

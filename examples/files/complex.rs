use bismuth::{zgemm, CTranspose::*, Layout::RowMajor};

fn main() {
    let v = [[1., 2.], [3., -1.]];
    let mut out = [[0., 0.]];
    // v* v = |1 + 2i|² + |3 - i|²
    zgemm(RowMajor, ConjTrans, NoTrans, 1, 1, 2,
          [1., 0.], &v, 1, &v, 1, [0., 0.], &mut out, 1);
    assert_eq!(out[0], [15., 0.]);
    println!("{out:?}");
}

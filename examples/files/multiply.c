#include "bismuth.h"
#include <assert.h>
#include <stdio.h>

int main(void) {
    double a[] = {1, 2, 3, 4, 5, 6};
    double b[] = {7, 8, 9, 10, 11, 12};
    double c[4] = {0};

    cblas_dgemm(CblasRowMajor, CblasNoTrans, CblasNoTrans,
                2, 2, 3, 1, a, 3, b, 2, 0, c, 2);

    assert(c[0] == 58 && c[1] == 64 && c[2] == 139 && c[3] == 154);
    printf("%.0f %.0f\n%.0f %.0f\n", c[0], c[1], c[2], c[3]);
    return 0;
}

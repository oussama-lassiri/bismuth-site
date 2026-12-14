#include "bismuth.h"
#include <math.h>
#include <stdio.h>

int main(void) {
    int n = 2, nrhs = 1, piv[2], info = 0;
    double a[] = {3, 1, 1, 2};
    double b[] = {9, 8};
    dgesv_(&n, &nrhs, a, &n, piv, b, &n, &info);
    if (info != 0) return 1;
    printf("x = %.8g, y = %.8g\n", b[0], b[1]);
    return !(fabs(b[0] - 2) < 1e-12 && fabs(b[1] - 3) < 1e-12);
}

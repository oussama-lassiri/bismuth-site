#include <math.h>
#include <stdio.h>
#include "bismuth.h"

int main(void) {
    enum { L = 4, doubles_per_field = L * L * L * L * 24 };
    static double b[doubles_per_field], x[doubles_per_field];
    b[0] = 1.0;  /* spin 0, color 0, real component at the origin */

    BismuthDirac *op = bismuth_dirac_setup(L, L, L, L, 0.5, 1.0, NULL);
    if (!op) return 1;
    double residual = INFINITY;
    int iterations = 0;
    int status = bismuth_dirac_solve_mrhs(op, 1, b, x, 1e-10, 500,
                                         &iterations, &residual);
    bismuth_dirac_destroy(op);
    if (status || !isfinite(residual) || residual > 1e-10) return 2;
    printf("matvecs = %d, relative residual = %.4e\n", iterations, residual);
    return 0;
}

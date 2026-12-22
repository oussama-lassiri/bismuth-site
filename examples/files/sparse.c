#include <bismuth.h>
#include <math.h>
#include <stdio.h>

int main(void) {
    /* Rows [4 -1 0], [-1 4 -1] and [0 -1 4], without the zeros. */
    const bismuth_int start[] = {0, 2, 5, 7};
    const bismuth_int col[] = {0, 1, 0, 1, 2, 1, 2};
    const double val[] = {4, -1, -1, 4, -1, -1, 4};
    const double b[] = {2, 4, 10};
    double x[3], worst;
    bismuth_int steps;
    int info = bismuth_dsparse_solve(3, 1, start, col, val, b, 3, x, 3,
                                     1e-10, 1000, &steps, &worst);
    if (info != 0)
        return 1;
    for (int i = 0; i < 3; i++)
        if (fabs(x[i] - (i + 1)) > 1e-8)
            return 1;
    printf("%.3f %.3f %.3f\n", x[0], x[1], x[2]);
    return 0;
}

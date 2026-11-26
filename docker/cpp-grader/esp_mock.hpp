#pragma once
#include <cstdint>
#include <cmath>
#include <iostream>
#include <string>
#include <vector>

struct MockMutex {
  int id = 0;
};

inline int g_passed = 0;
inline int g_failed = 0;

#define CHECK(cond, tag)                                                       \
  do {                                                                         \
    if (cond) {                                                                \
      ++g_passed;                                                              \
      std::cout << "PASS:" << (tag) << "\n";                                   \
    } else {                                                                   \
      ++g_failed;                                                              \
      std::cout << "FAIL:" << (tag) << "\n";                                   \
    }                                                                          \
  } while (0)

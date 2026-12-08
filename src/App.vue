<script setup lang="ts">
import { LazyMotion, MotionConfig } from "motion-v";
import { Toaster } from "@/components/ui/sonner";

const loadMotionFeatures = () => import("@/ux/motionFeatures").then((mod) => mod.domMax);
</script>

<template>
  <LazyMotion :features="loadMotionFeatures">
    <MotionConfig reduced-motion="user">
      <RouterView />
    </MotionConfig>
  </LazyMotion>
  <Toaster position="top-center" />
</template>

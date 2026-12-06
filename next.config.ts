import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "mammoth"],
  transpilePackages: ["three", "@react-three/drei"],
};

export default nextConfig;

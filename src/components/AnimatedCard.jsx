import { motion } from "framer-motion";
import Card from "./Card";
import { springs } from "../lib/interactions";

export default function AnimatedCard({ index = 0, ...cardProps }) {
  const delay = Math.min(index * 0.03, 0.5);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, ...springs.gentle }}
      whileHover={{
        scale: 1.02,
        boxShadow: "0 8px 30px rgba(0, 0, 0, 0.25)",
        transition: springs.snappy,
      }}
      whileTap={{
        scale: 0.98,
        transition: springs.snappy,
      }}
      style={{ borderRadius: "inherit" }}
    >
      <Card {...cardProps} />
    </motion.div>
  );
}

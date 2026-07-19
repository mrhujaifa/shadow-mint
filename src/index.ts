import { getClient } from "./config/chains.js";
import { analyzeContract } from "./analyzer/index.js";

const TEST_ADDRESS = "0x3dfeb685ec0857f9595197044412a2f4ba636fe0" as const;
const TEST_CHAIN = "mainnet" as const;
const TESTER_ADDRESS = "0x6f9FBA04733ff91De596dC5fb64034ee9c2eF7f2" as const;

async function main() {
  const client = getClient(TEST_CHAIN);
  const chainId = client.chain?.id ?? 0;

  const result = await analyzeContract(
    client,
    TEST_ADDRESS,
    chainId,
    TESTER_ADDRESS,
  );

  console.log(
    "--- Full Contract Analysis ---",
    JSON.stringify(
      result,
      (_key, value) => (typeof value === "bigint" ? value.toString() : value),
      2,
    ),
  );
}

main().catch((err) => {
  console.error("Analysis failed:", err);
  process.exit(1);
});

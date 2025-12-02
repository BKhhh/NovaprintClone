import type {
  CartTransformRunInput,
  CartTransformRunResult,
  Operation,
} from "../generated/api";

const NO_CHANGES: CartTransformRunResult = {
  operations: [],
};

//graphql query is handling the tag check.
type Config = {
  addOnPrice: string;
  bundleTitle: string;
};

export function cartTransformRun(
  input: CartTransformRunInput
): CartTransformRunResult {
  try {
    console.log("Function started, checking config");

    const metafield = input.cartTransform?.metafield;
    if (!metafield || !metafield.jsonValue) {
      console.log("No metafield or jsonValue found");
      return NO_CHANGES;
    }

    // Parse the new global configuration
    const config: Config = metafield.jsonValue as Config;
    // Update the config check
    if (!config || !config.addOnPrice || !config.bundleTitle) {
      console.log("Configuration is missing addOnPrice or bundleTitle");
      return NO_CHANGES;
    }

    console.log("Config loaded. Price:", config.addOnPrice, "Title:", config.bundleTitle);

    // Find all cart lines that match the target tag
    // check the 'isTargetProduct' boolean
    const targetLines = input.cart.lines.filter(
      (line) =>
        line.merchandise.__typename === "ProductVariant" &&
        line.merchandise.product.isTargetProduct === true
    );

    if (targetLines.length === 0) {
      // Update the log message
      console.log("No lines found with the '3d-printable' tag");
      return NO_CHANGES;
    }

    console.log(`Found ${targetLines.length} matching lines`);

    // Create an update operation for EACH matching line
    const operations: Operation[] = targetLines.map((line) => {
      let customPrice = config.addOnPrice;
      if (
        line.attribute &&
        line.attribute.key === "_custom_price" &&
        line.attribute.value
      ) {
        customPrice = line.attribute.value;
        console.log(
          `Found custom price in attribute for line ${line.id}:`,
          customPrice
        );
      }

      return {
        lineUpdate: {
          cartLineId: line.id,
          price: {
            adjustment: {
              fixedPricePerUnit: {
                amount: customPrice,
              },
            },
          },
          title: config.bundleTitle,
        },
      };
    });

    return {
      operations: operations,
    };
  } catch (error) {
    console.error("Function error:", error);
    return NO_CHANGES;
  }
}
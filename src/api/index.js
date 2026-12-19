// Everything the pages ask of the database, in one place: import { api } from "../api/index.js".
// Each file in this folder covers one area; this file puts them together.
import {fileUrl} from "./client.js";
import * as settings from "./settings.js";
import * as products from "./products.js";
import * as orders from "./orders.js";
import * as reviews from "./reviews.js";
import * as messages from "./messages.js";
import * as accounts from "./accounts.js";
import * as sellers from "./sellers.js";

export const api = {fileUrl, ...settings, ...products, ...orders, ...reviews, ...messages, ...accounts, ...sellers};

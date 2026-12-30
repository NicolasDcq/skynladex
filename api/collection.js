import { getCollection, putCollection, safely } from "../serveur/en-ligne.mjs";

export const GET = safely(getCollection);
export const PUT = safely(putCollection);

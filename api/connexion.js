import { connect, disconnect, safely } from "../serveur/en-ligne.mjs";

export const POST = safely(connect);
export const DELETE = safely(disconnect);

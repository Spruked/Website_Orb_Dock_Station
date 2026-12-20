#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod website_host;
fn main() { website_host::run(); }

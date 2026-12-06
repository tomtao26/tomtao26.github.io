#!/usr/bin/env ruby

Dir.chdir(__dir__)
ENV["BUNDLE_GEMFILE"] ||= File.join(__dir__, "Gemfile.preview")
ENV["BUNDLE_PATH"] ||= ".bundle/gems" if File.directory?(".bundle/gems")

begin
  require "bundler/setup"
rescue Bundler::BundlerError => error
  warn error.message
  abort "Install the preview dependencies with BUNDLE_GEMFILE=Gemfile.preview BUNDLE_PATH=.bundle/gems bundle install"
end

# Use the same Liquid layouts, includes and Markdown converters as GitHub Pages.
if ARGV.first == "--build"
  ARGV.replace(["build"])
else
  port = Integer(ARGV.first || ENV.fetch("PORT", "4000"))
  ARGV.replace(["serve", "--host", "127.0.0.1", "--port", port.to_s])
end

load Gem.bin_path("jekyll", "jekyll")

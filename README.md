# Project_PMS

A Blazor Web App targeting .NET 10, with server-side interactivity.

## Prerequisites

Install the following before running the project locally:

- [.NET 10 SDK](https://dotnet.microsoft.com/en-us/download/dotnet/10.0) for your operating system. Install the **SDK**, not just the runtime. The SDK includes the .NET and ASP.NET Core runtimes needed by this project.
- A modern web browser.

Check that a .NET 10 SDK is installed:

```sh
dotnet --list-sdks
```

The output should include a version beginning with `10.0.`. A .NET 9 SDK alone cannot build this project.

An IDE is optional. You can use VS Code with the [C# Dev Kit](https://marketplace.visualstudio.com/items?itemName=ms-dotnettools.csdevkit), or a Visual Studio version that supports .NET 10 with the **ASP.NET and web development** workload installed.

The current project does not require Node.js, npm, a database, Docker, or extra .NET workloads. Blazor is included in ASP.NET Core; there is no separate Blazor installation.

## Clone and run

```sh
git clone https://github.com/Joao-Ascensao/Project_PMS.git
cd Project_PMS
dotnet restore
dotnet run --launch-profile http
```

Open [http://localhost:5252](http://localhost:5252) in your browser. Press `Ctrl+C` in the terminal to stop the app.

`dotnet restore` restores the project's NuGet dependencies. You do not need to download packages individually. It is also run automatically by `dotnet run` and `dotnet build`, so the explicit restore step is optional. Internet access may be needed when dependencies are first restored.

## Build

To check that the project compiles without starting the server:

```sh
dotnet build
```
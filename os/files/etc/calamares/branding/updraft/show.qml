import QtQuick 2.15

Item {
    function onActivate() {}
    function onLeave() {}
    Image { anchors.fill: parent; source: "slide.jpg"; fillMode: Image.PreserveAspectCrop }
    Column {
        anchors { left: parent.left; bottom: parent.bottom; margins: 36 }
        spacing: 8
        Text { text: "Installing Updraft"; color: "white"; font.pixelSize: 30; font.bold: true }
        Text { text: "This usually takes 5 to 15 minutes. You can leave it running."; color: "#d9f2ea"; font.pixelSize: 16 }
    }
}
